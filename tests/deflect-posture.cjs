'use strict';
// Every deflect builds posture (pass 319, CONFIG.finisher.deflect; docs/combat-rework.md fault 6): a deflected blow fills
// a share of the next crack, the string's last blow a whole one, and a full share cracks the guard. Once a blow, however
// many players deflect it; the share rides the server's frames to every screen. Runs the shared simulation (Boss Rush,
// alone or online), the server's own claim path (Simulation.parry).
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation();
const dt = 1 / 60;
const { CONFIG } = sim.inspect(), D = CONFIG.finisher.deflect;
assert.ok(D > 0 && D < 1, 'a deflect is a share of a crack');
sim.start('arena', 'pillagerCaptain');
const e = sim.inspect().Game.duel;
sim.setPlayers(['a', 'b'].map(id => ({ id, x: e.x, y: e.y, z: e.z + 1, hp: 120, state: 'idle' })));
const a = e.def.attacks.find(a => a.hits.length === 3 && !a.noParry);
const deflect = (hit, ids = ['a']) => {
  e.beginAttack(a); e.hitIndex = hit; sim.tick(dt);
  for (const id of ids) assert.equal(sim.parry(id, { enemy: e.netId, serial: e.netAttack, hit }), true, `${id} deflects blow ${hit + 1}`);
};
// The string's first two blows: posture, no crack yet.
deflect(0, ['a', 'b']);
assert.equal(e.cracks, 0, 'one deflect does not crack the guard');
assert.ok(Math.abs(e.posture - D) < 1e-9, `two players deflecting one blow fill one share (${e.posture})`);
const frame = sim.frame().enemies.find(s => s.id === e.netId);
assert.ok(Math.abs(frame.posture - D) < 1e-9, 'the share rides the frame to every screen');
deflect(1);
assert.equal(e.cracks, 0, 'two deflects still do not crack it');
assert.ok(Math.abs(e.posture - 2 * D) < 1e-9, `two shares (${e.posture})`);
// The last blow: a whole crack, and what ran over carries on.
deflect(2);
assert.equal(e.cracks, 1, 'the last blow deflected cracks the guard');
assert.ok(Math.abs(e.posture - 2 * D) < 1e-9, `the shares before it stay toward the next crack (${e.posture})`);
// Enough plain deflects crack it with no last blow and no counter: deflecting alone breaks a guard.
let n = 0;
for (let i = 0; i < 10 && e.cracks < 2; i++) { for (let k = 0; k < 40; k++) sim.tick(dt); deflect(0); n++; }
assert.equal(e.cracks, 2, 'plain deflects crack the guard on their own');
assert.equal(n, Math.ceil((1 - 2 * D) / D - 1e-9), `after the shares it lacked (${n} deflects)`);
// A late claim for an earlier blow of the same attack counts nothing (pass 319 review).
{
  for (let k = 0; k < 40; k++) sim.tick(dt);
  e.cracks = 0; e.posture = 0; e.beginAttack(a); sim.tick(dt);
  const msg = hit => ({ enemy: e.netId, serial: e.netAttack, hit });
  assert.ok(sim.parry('a', msg(0)));
  e.hitIndex = 1; sim.tick(dt); assert.ok(sim.parry('a', msg(1)));
  sim.parry('b', msg(0));
  assert.ok(Math.abs(e.posture - 2 * D) < 1e-9, `a late claim for blow 1 adds nothing (${e.posture})`);
}
// A training dummy that is not crackable gains nothing.
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const dummy = { training: true, def: {}, state: 'idle', cracks: 0 };
g('deflectPosture')(dummy, null, true);
assert.ok(!dummy.posture && dummy.cracks === 0, 'a dummy that is not crackable gains nothing');
console.log(`Deflect posture: each deflect fills ${D} of a crack, the last blow a whole one, once a blow, sent to every screen; passed.`);
