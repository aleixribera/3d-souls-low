'use strict';
// Hyper-armour on a committed swing (pass 316, CONFIG.enemy.armour; docs/combat-freeflow.md "Kept from the Souls rework"): past `from` of its wind-up and
// through its strike, a foe keeps its swing through light blows (damage lands, no flinch, no stagger, its poise never
// broken that way); a heavy-tier blow still breaks its poise and staggers it; early in the wind-up a light blow flinches
// it out of the swing. And the clang on a shield: no flash on the body, a small rock. Runs the shared simulation, so
// online play gets the same.
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation();
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const CONFIG = g('CONFIG'), PLAYER_DEF = g('PLAYER_DEF'), makeStrike = g('makeStrike'), ES = g('ES'), Enemy = g('Enemy'), ENEMY_BY_ID = g('ENEMY_BY_ID');
sim.start('arena', 'hollow');
const e = sim.inspect().Game.duel;
assert.ok(e && !e.isBoss() && e.def.flinchTime > 0, 'a foe that flinches');
const from = { x: e.x, y: e.y, z: e.z - 1.5, id: 'a' };
const A = CONFIG.enemy.armour, atk = e.def.attacks[0], h = atk.hits[0];
const strike = id => makeStrike(PLAYER_DEF.moveset.attacks[id], false, 0);
function windup(at) {
  e.setState(ES.IDLE); e.poise = e.def.poise; e.hp = e.def.hp; e.mash = 0; e.kx = e.kz = 0;
  e.beginAttack(atk); e.stateTime = h.startup * at;
}
// Late in the wind-up: light after light lands, and the swing goes on.
windup(A.from + 0.1);
assert.ok(e.state === ES.WINDUP && e.armoured(), 'armoured past armour.from');
e.hp = 1e4;   // a body to take them all
for (let i = 0; i < 6; i++) { e.mash = 0; e.takeHit(strike('light'), from); }
assert.equal(e.state, ES.WINDUP, `six lights and it keeps its swing (${e.state})`);
assert.ok(e.hp < 1e4 - 5 * PLAYER_DEF.moveset.attacks.light.damage, 'the lights all did their damage');
assert.equal(e.poise, e.def.poise, 'its poise untouched by lights (no stagger banked for after the swing)');
assert.equal(e.recoilK, A.recoil, 'its body only rocks a little');
// A heavy-tier blow that breaks its poise staggers it through the armour (on a fresh poise).
assert.ok(PLAYER_DEF.moveset.attacks.heavy.poise >= e.def.poise, 'the heavy breaks the poise of this foe');
e.takeHit(strike('heavy'), from);
assert.equal(e.state, ES.STAGGER, `a heavy blow staggers it through the armour (${e.state})`);
// Through the strike itself, the same.
windup(0); e.setState(ES.ACTIVE);
e.takeHit(strike('light'), from);
assert.equal(e.state, ES.ACTIVE, 'a light in its strike does not stop it');
// A string's later blow is armoured from its first frame.
windup(0); e.hitIndex = 1; e.stateTime = 0;
assert.ok(e.armoured(), 'a later blow of a string is armoured at once');
// Early in the wind-up a light blow flinches it out of the swing: hitting first wins.
windup(A.from * 0.5);
assert.ok(!e.armoured(), 'not yet armoured');
e.takeHit(strike('light'), from);
assert.equal(e.state, ES.HURT, `an early light flinches it out of its wind-up (${e.state})`);
// The clang on a shield: steel, not flesh.
const w = new Enemy(ENEMY_BY_ID.pillagerBrute, { x: 0, y: 0, z: 0, yaw: 0, behavior: 'gated' });
w.notice = 0; w.setState(ES.IDLE);
assert.ok(w.guarding(), 'a shield up');
const r = w.takeHit(strike('light'), { x: 0, y: 0, z: 2, id: 'a' });
assert.ok(r.blocked && w.tint === 0 && w.recoilK === CONFIG.fx.clangRecoil, `the clang: no flash on its body, a small rock (${w.tint}, ${w.recoilK})`);
console.log('Foe armour: lights keep a committed swing going, a heavy staggers it, an early light flinches it; a shield clangs passed.');
