'use strict';
// Out-of-combat natural regeneration (pass 464, CONFIG.player.regen; Aleix, 2026-12-06: "natural health regeneration for
// the player after a while outside combat is a great idea"). Checked in the headless simulation's engine:
//   1. (pass 476) a foe that has noticed him does not stop the regeneration: it is a slow drip at `rate` a second while engaged;
//   2. losing health, or swinging / parrying, resets the calm: no regeneration before `delay` s after the last one;
//   3. after `delay` s calm it regenerates smoothly, at `rate` of the max a second, to the full bar, and never above it;
//   4. an unaware foe (not yet noticed the player) does not count as combat;
//   5. a dead player never regenerates;
//   6. rally's win-back and the lantern's full refill still heal as before.
// Usage: node tests/out-of-combat-regen.cjs
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 464 });
const G = n => sim.inspect().Game.update.constructor('return ' + n)();
const ES = G('ES'), PS = G('PS'), CONFIG = G('CONFIG'), Enemy = G('Enemy'), Player = G('Player'), ENEMY_BY_ID = G('ENEMY_BY_ID'), PLAYER_DEF = G('PLAYER_DEF');
// A flat open arena, as tests/no-ghost-hitboxes.cjs sets it (the player's update reads the level's world).
sim.inspect().Game.update.constructor(`world = { minX: -60, maxX: 60, minZ: -60, maxZ: 60, halfZ: 60, gates: [], gateThickness: 0.5, solids: null, killY: -99, groundAt: () => 0 };`)();

const R = CONFIG.player.regen, DT = 1 / 60, NO_MOVE = { x: 0, z: 0, has: false };
const foeOf = state => { const e = new Enemy(ENEMY_BY_ID.harpooner, { x: 3, y: 0, z: 0, yaw: 0, behavior: 'gated' }); e.setState(state); return e; };
// A body with no one at its controls: every press is a no-op (the stub answers false to each input).
const NO_INPUT = new Proxy({}, { get: () => () => false });
const wounded = frac => { const p = new Player(PLAYER_DEF, 0, 0, 0, 0); p.ctl = NO_INPUT; p.hp = p.lastHp = p.rallyHp = p.hpCap() * frac; return p; };
// Step the player `secs` s, with `foes` in the level; returns the health seen after each step.
function live(p, secs, foes = []) {
  const seen = [];
  for (let t = 0; t < Math.round(secs / DT); t++) { p.update(DT, NO_MOVE, foes, null); seen.push(p.hp); }
  return seen;
}
const cap = p => p.hpCap();

// 1. (pass 476) A foe that has noticed the player does not hold the regeneration off: it drips at `rate` while engaged.
{
  const p = wounded(0.4), start = p.hp, foe = foeOf(ES.CHASE);
  assert.ok(foe.fightingPlayer(), 'the chasing foe is fighting the player');
  live(p, R.delay + 0.5, [foe]);
  const h0 = p.hp;
  live(p, 1, [foe]);
  assert.ok(h0 > start, 'a wounded player with a foe on him still regenerates once `delay` s have passed');
  assert.ok(Math.abs((p.hp - h0) / p.maxHp - R.rate) < R.rate * 0.05, 'with a foe on him, health rises at CONFIG.player.regen.rate a second');
}

// 2. Losing health or swinging resets the calm: no regeneration before `delay` s after the last one.
{
  const p = wounded(0.6);
  live(p, 3);                                   // calm for 3 s
  p.hp -= 0.05 * p.maxHp;                       // a blow lands
  const hit = p.hp;
  live(p, R.delay - 1);                         // delay - 1 s since the blow
  assert.equal(p.hp, hit, 'no regeneration until `delay` s have passed since the last health lost');
  p.setState(PS.PARRY);                         // a parry (an attack/parry keeps the calm reset too)
  live(p, 0.2);
  p.setState(PS.IDLE);                          // the parry is over (its own state machine ends it)
  const swung = p.hp;
  live(p, R.delay - 1);
  assert.equal(p.hp, swung, 'a parry resets the calm: no regeneration within `delay` s of it');
  live(p, 2);
  assert.ok(p.hp > swung, 'once the calm has run its `delay`, health comes back');
}
{
  // (pass 476) A swing pauses the drip as well, for `delay` s after it.
  const p = wounded(0.5);
  live(p, R.delay + 1);
  p.startAttack(PLAYER_DEF.moveset.attacks.light, NO_MOVE, null, []);   // a real light swing
  live(p, 0.2);
  assert.equal(p.state, PS.ATTACK, 'the swing is under way');
  const swung = p.hp;
  live(p, R.delay - 1);
  assert.equal(p.hp, swung, 'a swing pauses the regeneration for `delay` s');
  live(p, 2);
  assert.ok(p.hp > swung, 'and it resumes once `delay` s have passed since the swing');
}

// 3. Out of combat for `delay` s it regenerates smoothly to the full bar, never above it.
{
  const p = wounded(0.2), cap0 = cap(p);
  let prev = p.hp, rises = 0, maxSeen = p.hp;
  // At `rate` a second (1.25%), 80% of the bar takes about 64 s after the `delay`.
  for (const hp of live(p, R.delay + 70)) {
    assert.ok(hp >= prev - 1e-9, 'health never drops while calm');
    if (hp > prev + 1e-9) rises++;
    prev = hp; maxSeen = Math.max(maxSeen, hp);
    assert.ok(hp <= cap0 + 1e-9, 'health never exceeds the maximum');
  }
  assert.equal(p.hp, cap0, 'out of combat, health regenerates to the full bar');
  assert.ok(rises > 60, 'regeneration is a smooth climb, one step at a time, not an instant refill');
  assert.ok(maxSeen <= p.maxHp + 1e-9, 'never over the max');
}
{
  // Exactly after the delay: a short time later the player is partway up, not full.
  const p = wounded(0.2), start = p.hp;
  live(p, R.delay + 1);
  assert.ok(p.hp > start && p.hp < cap(p), 'a second past the delay: regenerating, not yet full');
}

// 4. An unaware foe (it has not noticed the player) does not hold off the regeneration.
{
  const p = wounded(0.3), start = p.hp, foe = foeOf(ES.IDLE);
  assert.ok(!foe.fightingPlayer(), 'an idle foe has not noticed the player');
  live(p, R.delay + 2, [foe]);
  assert.ok(p.hp > start, 'an unaware foe in the room does not stop the regeneration');
}

// 5. A dead player never regenerates.
{
  const p = wounded(0.3);
  p.hp = 0; p.die();
  live(p, R.delay + 20);
  assert.equal(p.hp, 0, 'a dead player stays dead, no health back');
  assert.ok(!p.alive(), 'still dead');
}

// 6. Rally's win-back and the lantern's full refill still heal.
{
  const p = wounded(0.5);
  p.rally = p.maxHp * 0.2; p.rallyHold = 0;
  const was = p.hp;
  const won = p.rallyLanded({}, null, false);   // a light blow: the grey part wins back its share
  assert.ok(won > 0 && p.hp > was, 'landing a blow wins back rally health');
  assert.ok(p.hp - was >= p.maxHp * CONFIG.rally.light - 1e-9, 'a light blow wins back at least its share of the bar');
  const q = wounded(0.2);
  q.refill();
  assert.equal(q.hp, cap(q), 'a lantern refills the bar to the top at once');
  assert.equal(q.rally, 0, 'and nothing is left grey');
}

console.log(`out-of-combat-regen: a foe on the player is a slow drip, a blow or a swing resets the calm, ${R.delay} s calm then ${R.rate * 100}% a second to full, the dead and rally/lantern unchanged`);
