'use strict';
// Pass 465 (Shadow of War's rule: "a dodge or vault on a red cue ALWAYS answers at once"), opt-in behind
// CONFIG.player.commit.active (off by default: Corvel's balance breaks with it on, see config.js). With it on, a dash
// pressed in each phase of a light (wind-up, the strike's own active frames, follow-through, recovery) leaves the strike
// at once and goes into the roll; with it off, the strike's active frames hold. node tests/dodge-cancel.cjs
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation();
sim.start('arena', 'torchboy', ['torchboy']);
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const CONFIG = g('CONFIG'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), PS = g('PS'), PHASE = g('PHASE'), attackTimeline = g('attackTimeline');
const dt = CONFIG.step, Game = sim.inspect().Game;
const SHIPPED = CONFIG.player.commit.active;
assert.equal(SHIPPED, false, 'shipped default: the strike\'s active frames hold (opt-in until Corvel is retuned)');
CONFIG.player.commit.active = true;   // the opt-in path under test; restored below

const light = PLAYER_DEF.moveset.attacks.light;
const still = { x: 0, z: 0, has: false };
for (const phase of [PHASE.STARTUP, PHASE.ACTIVE, PHASE.FOLLOW, PHASE.RECOVERY]) {
  const p = new Player(PLAYER_DEF, 0, 0, 0); p.yaw = 0;
  for (const e of Game.enemies) { e.x = 60; e.z = 60; e.update = () => {}; }   // no foe in reach: a plain swing at air
  const pressed = new Set();
  p.ctl = { consume: a => { const v = pressed.has(a); pressed.delete(a); return v; }, isHeld: () => false, peek: a => pressed.has(a) };
  p.flowPick = () => light;
  pressed.add('light');
  const step = () => { p.savePrev(); p.update(dt, still, Game.enemies, null); };
  step();
  for (let i = 0; i < 600 && p.state === PS.ATTACK && attackTimeline(p.attack, p.attackT).phase !== phase; i++) step();
  assert.equal(p.state, PS.ATTACK, `${phase}: still in the light`);
  assert.equal(attackTimeline(p.attack, p.attackT).phase, phase, `${phase}: reached`);
  pressed.add('roll');
  step();
  assert.equal(p.state, PS.ROLL, `a dodge in the ${phase} frames answers at once (state ${p.state})`);
  assert.equal(p.hitbox, null, `${phase}: the strike's hitbox is cut with it`);
}

CONFIG.player.commit.active = SHIPPED;
console.log('dodge-cancel: ok');
