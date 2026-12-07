'use strict';
// Freeflow's zip (pass 408, docs/combat-freeflow.md "J, attack"): "no empty hits at a crowd" (Aleix, 2026-12-05). In a
// crowd of 8, 50 presses of attack with random directions: every press with a foe in reach carries the body into that
// foe with the swing and lands on him; the body travels with the strike and stops there (no slide after the blow is
// out); the long zips are several metres. With no foe in reach the swing goes where it is pushed. node tests/freeflow-zip.cjs
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation();
sim.start('arena', 'hollow', Array(7).fill('hollow'));
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const CONFIG = g('CONFIG'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), PS = g('PS'), PHASE = g('PHASE'), attackTimeline = g('attackTimeline');
const dt = CONFIG.step, Game = sim.inspect().Game, foes = Game.enemies;
assert.equal(foes.length, 8, 'a crowd of 8');
let seed = 408; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const p = new Player(PLAYER_DEF, 0, 0, 0); p.yaw = 0;
const pressed = new Set(); p.ctl = { consume: a => pressed.delete(a), isHeld: () => false, peek: a => pressed.has(a) };
const place = () => foes.forEach((e, i) => {   // a ring round the player, 2 to 8 m off, each a little off its slot
  const a = i / 8 * Math.PI * 2 + (rnd() - 0.5) * 0.5, r = 2 + rnd() * 6;
  e.x = p.x + Math.sin(a) * r; e.z = p.z + Math.cos(a) * r; e.y = p.y; e.update = () => {}; e.step = () => {};
});
let inReach = 0, landed = 0, slid = 0, worstSlide = 0, airs = 0, long = [];
for (let n = 0; n < 50; n++) {
  p.x = p.px = 0; p.z = p.pz = 0;   // (pass 453) each press from the arena's middle: a body drifted to a wall cannot zip through it
  place();
  const a = rnd() * Math.PI * 2, mv = { x: Math.sin(a), z: Math.cos(a), has: rnd() > 0.15 };
  const want = p.zipTarget(mv, foes);
  pressed.add('light');
  const x0 = p.x, z0 = p.z;
  let hit = false, out = null, steps = 0, started = false;
  for (; steps < 240; steps++) {
    p.savePrev(); p.update(dt, mv, foes, null);
    if (p.state === PS.ATTACK) started = true;
    if (p.hitbox && want && p.hitbox.overlaps(want)) hit = true;
    if (p.hitbox && !out) out = { x: p.x, z: p.z };
    if (started && p.state !== PS.ATTACK) break;
  }
  assert.ok(started, `press ${n}: the blow was swung`);
  if (want) {
    inReach++; if (hit) landed++;
    const slide = out ? Math.hypot(p.x - out.x, p.z - out.z) : 0;
    worstSlide = Math.max(worstSlide, slide); if (slide > 0.15) slid++;
    long.push(Math.hypot(p.x - x0, p.z - z0));
  } else airs++;
  p.setState(PS.IDLE); p.vx = p.vz = 0; p.comboFrom = null;
}
long.sort((a, b) => b - a);
console.log(`${inReach} presses with a foe in reach, ${landed} landed; ${airs} with none; worst slide after the blow ${worstSlide.toFixed(2)} m; longest zips ${long.slice(0, 3).map(d => d.toFixed(1)).join(', ')} m`);
assert.ok(inReach >= 40, `most presses had a foe in reach (${inReach})`);
assert.equal(landed, inReach, 'every press with a foe in reach landed on him');
assert.equal(slid, 0, `no slide after the blow is out (worst ${worstSlide.toFixed(2)} m)`);
assert.ok(long[2] >= 4, `three zips of 4 m or more (${long.slice(0, 3).map(d => d.toFixed(1)).join(', ')})`);
{ // nobody in reach: the swing goes where it is pushed, no zip
  foes.forEach((e, i) => { e.x = p.x + 30 + i; e.z = p.z; });
  const mv = { x: 0, z: 1, has: true };
  assert.equal(p.zipTarget(mv, foes), null, 'nobody in reach');
  pressed.add('light'); p.savePrev(); p.update(dt, mv, foes, null);
  assert.ok(p.state === PS.ATTACK && !p.zip && Math.abs(p.yaw) < 0.3, 'a swing at air, along the push');
  p.setState(PS.IDLE);
}
{ // the counter (CONFIG.parry.counterRange): a foe 4 m off, behind the player, winds up a blue blow; a tap of the
  // counter key turns it, the foe reels open, and the counter strike goes to him with no second press
  const resolveCombat = g('resolveCombat'), ES = g('ES'), e = foes[0], blue = e.def.attacks.find(a => a.signal === 'blue');
  foes.forEach((f, i) => { f.x = p.x + 30 + i; f.z = p.z; });
  e.x = p.x; e.z = p.z - 4; e.yaw = 0; p.yaw = 0; p.setState(PS.IDLE); p.riposte = 0; p.deflectLock = 0;
  e.attack = blue; e.hitIndex = 0; e.setState(ES.WINDUP); e.stateTime = 0.05;
  const game = { player: p, enemies: foes, hitstop: 0 };
  pressed.add('block'); p.savePrev(); p.update(dt, { x: 0, z: 0, has: false }, foes, null);
  resolveCombat(game);
  assert.equal(e.state, ES.PARRIED, `the blue blow was countered from behind, 4 m off (${e.state})`);
  let hit = false;
  for (let i = 0; i < 60; i++) { p.savePrev(); p.update(dt, { x: 0, z: 0, has: false }, foes, null); if (p.hitbox && p.hitbox.overlaps(e)) hit = true; }
  assert.ok(hit && p.attack && p.attack.id === PLAYER_DEF.moveset.counter.light, 'the counter strike went to him at once');
  const red = foes.map(f => f.def.attacks.find(a => a.signal === 'red')).find(Boolean) || g('ENEMY_DEFS').find(d => d.id === 'doorBrute').attacks.find(a => a.signal === 'red');
  assert.ok(!g('canParryHit')(red, 0), 'a red blow cannot be countered');
}
console.log('freeflow-zip: ok');
// (pass 453, Aleix: "Even if I'm not looking at an enemy, if any enemy is inside my attack range, target it") facing
// away, pushing away or pushing nothing: a press strikes the one foe in reach behind, never the air.
for (const [i, mv] of [[0, { x: 0, z: 1, has: true }], [1, { x: 0, z: 0, has: false }], [2, { x: 1, z: 0, has: true }]]) {
  p.x = p.px = 0; p.z = p.pz = 0; p.yaw = 0; p.setState(PS.IDLE); p.vx = p.vz = 0; p.comboFrom = null;
  foes.forEach((e, k) => { e.x = 40 + k * 3; e.z = 40; });
  const back = foes[0]; back.x = 0.4; back.z = -3.5; back.y = p.y;
  assert.equal(p.zipTarget(mv, foes), back, `case ${i}: the foe behind in reach is the target`);
  pressed.add('light'); let hit = false;
  for (let s = 0, started = false; s < 240; s++) { p.update(dt, mv, foes, null); if (p.state === PS.ATTACK) started = true; if (p.hitbox && p.hitbox.overlaps(back)) hit = true; if (started && p.state !== PS.ATTACK) break; }
  assert.ok(hit, `case ${i}: facing away, the press lands on the foe behind`);
}
console.log('facing away: every press landed on the foe behind in reach');
