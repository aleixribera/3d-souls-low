'use strict';
// Noise, Hushfall's rule (pass 388; docs/islands/hushfall/sheet.md "Noise is the island's rule", js/game-level.js noise):
// what the player is heard doing wakes and draws foes by distance, and a fight at prayer waits for a noise.
//  - The data: the level's `noise`, every fight's `hear`, prayer and sleep `still`, the Temple Dogs hearing furthest.
//  - Creep: a walk behind a monk at prayer is silent; stepping onto its ground wakes nobody (noise.stirs).
//  - Run: a run near a fight at prayer wakes it; the same run further than its reach does not (by distance).
//  - A blow landed wakes the rest of that fight, draws the next pillar's Temple Dogs (they hear everything) and leaves a
//    far pillar's monks at prayer; a foe drawn by a noise hunts past its leash (`hunt`).
//  - A woken foe's cry carries (`shout`); one woken far off by a noise does not cry again (no chain wakes the island).
// Through the server's simulation (js/lobby-sim.js), as Story with friends runs it; Game.update runs the same step alone.
// node tests/hushfall-noise.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 7 }), g = name => sim.inspect().Game.update.constructor('return ' + name)();
sim.start('level', 'hushfall');
const Game = sim.inspect().Game, noise = g('noise'), ES = g('ES'), PS = g('PS'), CONFIG = g('CONFIG'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF');
const L = Game.level, N = L.noise, dt = 1 / 60;

// ---- The data
assert.ok(N && N.run > 0 && N.blow > N.run && N.hunt > 0 && N.creep > 0, 'Hushfall hears runs, blows and cries');
const zone = id => Game.zones.find(z => z.id === `hf-${id}`), foes = id => Game.enemies.filter(e => e.zone === `hf-${id}`);
for (const id of ['shore', 'cells', 'scriptorium', 'last-gate', 'hall']) assert.ok(zone(id).still && zone(id).hear > 0, `${id}: at prayer or asleep, only a noise wakes it`);
for (const id of ['gate', 'lantern', 'kitchen']) assert.ok(!zone(id).still && zone(id).hear > 0, `${id}: awake or a chase, and it hears`);
assert.ok(foes('hall').every(e => e.state === ES.DORMANT), 'the sleeping hall sleeps');
assert.ok(foes('gate').every(e => e.hear > zone('cells').hear), 'the Temple Dogs hear furthest');
assert.ok(Game.zones.filter(z => z.hear).length === 13 && !zone('warden').hear, 'every fight but the Warden\'s hears');

// A player's body, moved by hand: `speed` m/s along +x this step.
const body = (x, z, y) => { const p = new Player(PLAYER_DEF, x, z, 0, y); p.px = x; p.pz = z; return p; };
const move = (p, speed, steps = 1) => { for (let i = 0; i < steps; i++) { p.px = p.x; p.pz = p.z; p.x += speed * dt; noise.step(L, Game.enemies, [p], dt); } };
const fresh = () => {
  for (const e of Game.enemies) { e.setState(e.home.state === ES.IDLE && e.behavior === 'slumber' ? ES.DORMANT : e.home.state); e.x = e.home.x; e.z = e.home.z; e.hp = e.def.hp; e.huntTime = 0; e.noiseHp = undefined; e.noiseUp = undefined; }
  for (const e of Game.enemies) if (e.behavior === 'slumber') e.setState(ES.DORMANT);
};
const awake = list => list.filter(e => !noise.unaware(e)).length;

// ---- Creep: a walk 3 m behind the cells' monks is silent; their ground does not wake them
{
  fresh();
  const [a] = foes('cells'), p = body(a.x - 3, a.z, a.y);
  noise.step(L, Game.enemies, [p], dt);
  move(p, CONFIG.player.walkSpeed, 60);
  assert.equal(awake(foes('cells')), 0, 'a walk is silent: still at prayer');
  assert.equal(noise.stirs(zone('cells')), false, 'standing on their ground wakes nobody');
}

// ---- Run: heard within its reach, not past it
{
  fresh();
  const [a] = foes('cells'), p = body(a.x - N.run + 2.5, a.z + 1, a.y);
  noise.step(L, Game.enemies, [p], dt);
  move(p, CONFIG.player.run.speed, 2);
  assert.ok(awake(foes('cells')) >= 1, 'a run within its reach wakes the cells');
  assert.ok(foes('cells').some(e => e.huntTime >= N.hunt - 0.1), 'drawn by a noise, it hunts past its leash');
  assert.equal(noise.stirs(zone('cells')), true, 'one up: the rest of the fight wakes with it');
  fresh();
  const q = body(a.x - 40, a.z - 30, a.y);   // the same run far off
  noise.step(L, Game.enemies, [q], dt);
  move(q, CONFIG.player.run.speed, 60);
  assert.equal(awake(foes('cells')), 0, 'a run far off is not heard');
}

// ---- With friends: the lobby rebuilds each player's stand-in from its pose every tick (no px, no state kept on it); a
// run is still heard, by the player's id, and one dodge is one noise
{
  fresh();
  const [a] = foes('cells'), heard = [], on = q => heard.push(q.kind);
  g('events').on('noise', on);
  const pose = (x, state) => ({ id: 'friend', x, y: a.y, z: a.z + 1, state, alive: () => true });
  let x = a.x - N.run - 6;
  for (let i = 0; i < 30; i++) noise.step(L, Game.enemies, [pose(x += CONFIG.player.walkSpeed * dt, PS.WALK)], dt);
  assert.equal(awake(foes('cells')), 0, 'a friend walking up is silent');
  for (let i = 0; i < 30; i++) noise.step(L, Game.enemies, [pose(x, PS.ROLL)], dt);
  assert.equal(heard.filter(k => k === 'roll').length, 1, 'one dodge, one noise');
  fresh();
  for (let i = 0; i < 90; i++) noise.step(L, Game.enemies, [pose(x += CONFIG.player.run.speed * dt, PS.WALK)], dt);
  assert.ok(awake(foes('cells')) >= 1, 'a friend running in is heard');
  g('events').off && g('events').off('noise', on);
}

// ---- A blow landed: its own fight wakes, the dogs over the span come, a far pillar keeps praying
{
  fresh();
  const [echo] = foes('shore'), p = body(echo.x, echo.z - 1.5, echo.y);
  noise.step(L, Game.enemies, [p], dt);
  assert.equal(awake(Game.enemies.filter(e => e.zone)), 0, 'nobody up before the blow');
  echo.hp -= 10;
  noise.step(L, Game.enemies, [p], dt);
  const dogs = foes('gate'), d = Math.hypot(dogs[0].x - echo.x, dogs[0].z - echo.z);
  assert.ok(d > N.blow, `the gate's dogs stand past a blow's plain reach (${d.toFixed(0)} m)`);
  assert.equal(awake(dogs), dogs.length, 'the Temple Dogs hear the shore fight and come');
  assert.ok(dogs.every(e => e.huntTime > 0 && e.lastSeen), 'they come to the player');
  assert.equal(awake(foes('cells')) + awake(foes('lantern')), 0, 'the pillars further out keep at prayer');
}

// ---- A cry: a foe that notices you near it cries out; one drawn from afar does not
{
  fresh();
  const [a, b] = foes('cells'), p = body(a.x, a.z - 4, a.y);
  noise.step(L, Game.enemies, [p], dt);
  const heard = []; g('events').on('noise', q => heard.push(q.kind));
  a.wake(p); noise.step(L, Game.enemies, [p], dt);
  assert.ok(heard.includes('shout'), 'a monk that sees you cries out');
  assert.equal(noise.unaware(b), false, 'its fellow hears the cry');
  fresh(); heard.length = 0;
  const far = body(foes('shore')[0].x, foes('shore')[0].z, foes('shore')[0].y);
  noise.step(L, Game.enemies, [far], dt);
  foes('shore')[0].hp -= 10; noise.step(L, Game.enemies, [far], dt); noise.step(L, Game.enemies, [far], dt);
  assert.equal(heard.filter(k => k === 'shout').length, 0, 'the dogs drawn from afar do not cry again');
}

// ---- A level without `noise` is untouched (Corvel)
{
  const before = JSON.stringify(Game.enemies.map(e => e.state));
  noise.step({ ...L, noise: undefined }, Game.enemies, [body(0, 0, 2)], dt);
  assert.equal(JSON.stringify(Game.enemies.map(e => e.state)), before, 'no noise, no change');
}
console.log('hushfall-noise: ok');
