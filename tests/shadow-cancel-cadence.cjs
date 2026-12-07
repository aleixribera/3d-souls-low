'use strict';
// Shadow of War combat, the cancel and crowd half (pass 488; docs/combat-freeflow.md "Cancels", "Crowd"):
//  (a) a live telegraphed threat: the counter key turns the blow out of the player's own swing at once (windup, strike,
//      follow-through or recovery), and a dodge cancels it from the same points (player.cancellable);
//  (b) a waiting foe in a turn-taking group (Story rules) orbits its place at CONFIG.ai.orbit.speed, so the crowd reads as
//      waiting, not stuck; Boss Rush (no turn rules) keeps its old standing place.
// node tests/shadow-cancel-cadence.cjs
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation();
sim.start('arena', 'hollow', Array(3).fill('hollow'));
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const CONFIG = g('CONFIG'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), crowd = g('crowd');
const PS = g('PS'), ES = g('ES'), PHASE = g('PHASE'), attackTimeline = g('attackTimeline'), canParryHit = g('canParryHit');
const Game = sim.inspect().Game, foes = Game.enemies;
const dt = CONFIG.step;
const idle = { x: 0, z: 0, has: false };

// A presses source the player reads as a person's hands (counterPress takes a person's counter only through `input`).
const presses = new Set();
const hands = { peek: k => presses.has(k), consume: k => presses.delete(k) };
// The game's own `input` is not loaded headless: the person's hands are this source (counterPress reads `input` as a person).
sim.inspect().Game.update.constructor('return globalThis')().input = hands;
const place = (e, x, z) => { e.x = x; e.z = z; e.y = 0; e.update = () => {}; e.step = () => {}; };
const phaseAt = (p) => attackTimeline(p.attack, p.attackT).phase;

// (a) ---------------------------------------------------------------------------------------------
const ATTACK_KEYS = ['light', 'light2', 'light3'];
const cancelFrom = (phase) => {   // a strike of the light string, its clock set into the phase asked for
  const p = new Player(PLAYER_DEF, 0, 0, 0); p.yaw = 0; p.ctl = hands;
  p.startAttack(PLAYER_DEF.moveset.attacks[ATTACK_KEYS[0]], idle, null, foes);
  assert.equal(p.state, PS.ATTACK, 'the swing is out');
  for (let t = 0; t < 10; t += dt / 4) { p.attackT = t; if (phaseAt(p) === phase) break; }
  assert.equal(phaseAt(p), phase, `the swing can be set to its ${phase} phase`);
  return p;
};
// A foe in its windup: a blue sign is up (counterOpen), in front of the player, within counter reach.
function threaten(p, phaseFoe = 0) {
  const e = foes[0];
  place(e, 0, 1.6);
  e.alive = () => true;
  const a = Object.values(e.def.attacks).find(x => x && x.hits && canParryHit(x, 0));
  assert.ok(a, 'a foe has a parryable blow for the sign');
  e.attack = a; e.hitIndex = 0; e.state = ES.WINDUP; e.stateTime = phaseFoe; e.attackNo = (e.attackNo || 0) + 1;
  return e;
}

// The counter key, pressed in each phase of the swing, takes the blow out of it at once.
for (const phase of [PHASE.STARTUP, PHASE.ACTIVE, PHASE.FOLLOW, PHASE.RECOVERY]) {
  const p = cancelFrom(phase);
  const e = threaten(p);
  presses.clear(); presses.add('block');
  const was = p.attack;
  const hit = p.counterPress(idle, foes);
  assert.ok(hit, `a counter in the ${phase} phase of the swing takes it (a live blue sign)`);
  // The swing is cut: what is out now is the counter strike (or nothing), never the blow it was in.
  assert.ok(p.state !== PS.ATTACK || p.attack !== was, `the counter cuts the ${phase} phase`);
  assert.ok(p.attack !== was || p.attack === PLAYER_DEF.moveset.attacks.counter, 'the swing went out for the counter strike');
  assert.equal(p.hitbox, null, 'the cut swing has no live hitbox left');
  assert.equal(p.charge, 2, 'the counter is the step\'s action');
  assert.ok(!presses.has('block'), 'the counter press is used up');
  assert.ok(e.state !== ES.WINDUP || e.attack, 'the threat is answered, not left mid-windup in a broken state');
}

// Without a sign showing, a counter press does nothing to a swing (the sign is the whole window).
{
  const p = cancelFrom(PHASE.STARTUP);
  const e = foes[0]; place(e, 0, 1.6); e.state = ES.CHASE; e.attack = null;
  presses.clear(); presses.add('block');
  assert.equal(p.counterPress(idle, foes), false, 'no blue sign: no counter out of the swing');
  assert.equal(p.state, PS.ATTACK, 'the swing goes on');
}

// A dodge cancels the swing from its strike on and from the recovery (the same points as a counter), and is kept
// (queued) from the strike's start (cancellable is false only in the very first frames of the windup for a dodge).
for (const phase of [PHASE.ACTIVE, PHASE.FOLLOW, PHASE.RECOVERY]) {
  const p = cancelFrom(phase);
  assert.equal(p.cancellable(), true, `a dodge in the ${phase} phase cancels the swing`);
}

// A heavy's charge held is not cancelled: the blow is the charge's.
{
  const p = cancelFrom(PHASE.STARTUP); p.charge = 1;
  assert.equal(p.cancellable(), false, 'a charge being held is not cancelled');
}

// (b) ---------------------------------------------------------------------------------------------
// Story rules (a turn-taking group): a waiting foe at its hold distance, with a place, drifts round it.
const p = new Player(PLAYER_DEF, 0, 0, 0); p.yaw = 0;
const waiter = foes[1];
const sweep = (foe, rules) => {
  crowd.forLevel = rules;
  place(foe, 0, 0);
  foe.state = ES.CHASE; foe.turnNext = false; foe.stepIn = false; foe.backingOff = false;
  foe.slot = 0;   // its place: straight ahead of the player
  const want = foe.holdDistance();
  foe.x = Math.sin(foe.slot) * want; foe.z = Math.cos(foe.slot) * want;
  let tangent = 0, speed = 0;
  for (let i = 0; i < 120; i++) {
    const [vx, vz] = foe.holdVelocity(p, Math.hypot(foe.x - p.x, foe.z - p.z), dt);
    speed = Math.max(speed, Math.hypot(vx, vz));
    tangent = Math.max(tangent, Math.abs(vx * Math.cos(foe.slot) - vz * Math.sin(foe.slot)));
    foe.x += vx * dt; foe.z += vz * dt;
  }
  return { speed, tangent };
};
{
  const story = sweep(waiter, { story: true });
  assert.ok(story.tangent > 0.05, `a waiting foe in a Story group orbits its place (tangent ${story.tangent.toFixed(3)})`);
  assert.ok(story.speed <= waiter.def.speed + 1e-6, 'the orbit stays at walking pace');
  const rush = sweep(waiter, null);
  assert.ok(rush.tangent < 1e-6, 'no turn rules (Boss Rush): the foe keeps its place, unchanged');
}
crowd.forLevel = undefined;
console.log('shadow-cancel-cadence: ok');
