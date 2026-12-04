'use strict';
// Foes answer a mashed string (Aleix, 2026-12-04: "Repeated attacks should be punished, enemies should not be dumb in the
// sense that they just let themselves get cooked"; CONFIG.enemy.mash.foeHits, Enemy.takeHit). node tests/mash-answer.cjs
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation();
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const CONFIG = g('CONFIG'), PLAYER_DEF = g('PLAYER_DEF'), ES = g('ES');
const M = CONFIG.enemy.mash;
assert.ok(M.foeHits >= 2 && M.foeHits <= 4, 'a short string lands, a long one is answered');
const light = Object.keys(PLAYER_DEF.moveset.attacks).find(k => !PLAYER_DEF.moveset.attacks[k].heavy);
const me = { x: 0, z: -1.5, id: 'p1', alive: () => true };
const strike = (extra = {}) => ({ attackId: light, damage: 1, poise: 1, ...extra });
function foe() { sim.start('arena', 'torchboy'); const e = sim.inspect().Game.enemies[0]; e.x = e.z = 0; e.hp = 1e6; e.yaw = Math.PI; e.mash = 0; e.setState(ES.CHASE); return e; }
const blows = (e, n, gap, s = strike) => { const out = []; for (let i = 0; i < n; i++) { e.chainTime = i ? gap : Infinity; out.push(e.takeHit(s(), me, 0, 0)); } return out; };
{ const e = foe(), r = blows(e, M.foeHits + 1, 0.5);
  assert.ok(r.slice(0, M.foeHits).every(o => !o.blocked), `a string of ${M.foeHits} lands`);
  assert.ok(r[M.foeHits].blocked, 'the next quick blow is turned');
  assert.equal(e.state, ES.WINDUP, `and the foe answers at once (${e.state})`); }
{ const e = foe(), r = blows(e, M.foeHits + 2, M.gap + 0.1);
  assert.ok(r.every(o => !o.blocked), 'blows with a pause between them all land'); }
{ const e = foe(), r = blows(e, M.foeHits + 1, 0.5, () => strike({ heavy: true }));
  assert.ok(r.every(o => !o.blocked), 'heavies are not turned'); }
console.log('mash-answer: ok');
