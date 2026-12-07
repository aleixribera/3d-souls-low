'use strict';
// Hit reactions by the blow's weight (pass 312b, CONFIG.enemy.react; docs/combat-freeflow.md "Kept from the Souls rework"): a light blow flinches a
// foe for its flinchTime where it stands; a heavy-tier blow that leaves its poise whole reels it heavyFlinch x as long
// and drives it further back. Runs the shared simulation, so online play gets the same.
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation();
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const CONFIG = g('CONFIG'), PLAYER_DEF = g('PLAYER_DEF'), makeStrike = g('makeStrike'), ES = g('ES');
sim.start('arena', 'hollow');
const e = sim.inspect().Game.duel;
assert.ok(e && !e.isBoss() && e.def.flinchTime > 0, 'a foe that flinches');
const from = { x: e.x, y: e.y, z: e.z - 1.5, id: 'a' };
function take(attackId) {
  e.setState(ES.IDLE); e.poise = e.def.poise; e.kx = e.kz = 0; e.hp = e.def.hp; e.mash = 0;
  e.takeHit(makeStrike(PLAYER_DEF.moveset.attacks[attackId], false, 0), from);
  return { state: e.state, flinch: e.flinchFor, push: Math.hypot(e.kx, e.kz) };
}
const light = take('light'), heavy = take('finisher1');
const R = CONFIG.enemy.react;
assert.equal(light.state, ES.HURT, 'a light blow flinches it');
assert.equal(light.flinch, e.def.flinchTime, 'for its own flinchTime');
if (heavy.state === ES.HURT) {
  assert.ok(Math.abs(heavy.flinch - e.def.flinchTime * R.heavyFlinch) < 1e-9, `a heavy one reels it ${R.heavyFlinch}x as long (${heavy.flinch})`);
  assert.ok(heavy.push > light.push * 1.5, `and drives it further back (${heavy.push.toFixed(2)} against ${light.push.toFixed(2)})`);
} else assert.equal(heavy.state, ES.STAGGER, 'or a heavy one breaks its poise outright');
console.log('Hit reactions: a light blow flinches, a heavy one reels and drives the foe back passed.');
