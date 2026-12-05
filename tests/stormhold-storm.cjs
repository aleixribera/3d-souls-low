'use strict';
// The storm's mark, Stormhold's rule (pass 441; js/storm-mark.js, docs/story/stormhold-progress.md "The one big idea"): in a
// fight under the storm the sky marks the player first; a landed blow from whoever wears it hands it to the one struck
// (not a blocked blow, not a stun, not straight back inside the guard); when the mark runs out the bolt falls on its
// wearer and splashes those near; then the sky marks the player again. Held as relations to the level's own `storm`.
// Through the server's simulation, stepping the foes and the storm as Game.update does.
// node tests/stormhold-storm.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 7 }), g = name => sim.inspect().Game.update.constructor('return ' + name)();
sim.start('level', 'stormhold');
const Game = sim.inspect().Game, storm = g('stormMark'), events = g('events'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), ES = g('ES');
const L = Game.level.storm, dt = 1 / 60;
assert.ok(storm.on(Game), 'Stormhold fights under the storm');
const zone = Game.zones.find(z => z.id === 'sh-shingle');
const foes = Game.enemies.filter(e => e.zone === zone.id);
assert.ok(foes.length >= 2, `the shingle has its pack (${foes.length})`);
const p = new Player(PLAYER_DEF, foes[0].x, foes[0].z - 8, 0, foes[0].y); p.hp = p.maxHp = 1000;
Game.player = p;
const heard = { stormMark: [], stormBolt: [] };
for (const k of Object.keys(heard)) events.on(k, q => heard[k].push({ ...q, t }));
let t = 0;
const step = (secs, foesToo = false) => { for (let i = 0; i < Math.ceil(secs / dt); i++) { t += dt; if (foesToo) for (const e of foes) if (e.alive()) e.update(dt, p); storm.update(Game, dt, p); } };
const strike = (attacker, target, o = {}) => events.emit('strike', { strike: { damage: 1, ...(o.stun ? { stun: true } : {}), ...(o.red ? { rollOnly: true } : {}) }, attacker, target, at: { x: 0, y: 0, z: 0 }, blocked: !!o.blocked });

step(1);
assert.equal(storm.wearer(Game), null, 'no storm before the fight wakes');
for (const e of foes) e.wake(p);
step(L.first - 0.2);
assert.equal(storm.wearer(Game), null, 'the sky waits a moment once the fight wakes');
step(0.4);
assert.equal(storm.wearer(Game) && storm.wearer(Game).body, p, 'then it marks the stranger: the player');
// A blocked blow and a stun hand nothing on; a landed blow does.
strike(p, foes[0], { blocked: true }); assert.equal(storm.wearer(Game).body, p, 'a blow a guard turns hands nothing on');
strike(p, foes[0], { stun: true }); assert.equal(storm.wearer(Game).body, p, 'a stun hands nothing on');
strike(foes[1], p); assert.equal(storm.wearer(Game).body, p, 'a blow from a body that does not wear it changes nothing');
const leftBefore = storm.wearer(Game).left;
strike(p, foes[0]);
assert.equal(storm.wearer(Game).body, foes[0], 'a landed blow hands it to the foe struck');
assert.ok(Math.abs(storm.wearer(Game).left - Math.max(leftBefore, L.pass)) < 1e-6, 'passing never restarts its clock, and leaves at least a moment');
strike(foes[0], p); assert.equal(storm.wearer(Game).body, foes[0], 'not straight back inside the guard');
step(L.guard + 0.05);
// Its wearer's blow hands it back; then the player passes it to the second foe, standing beside the third.
strike(foes[0], p); assert.equal(storm.wearer(Game).body, L.back === 'red' ? foes[0] : p, 'a blue blow landed keeps it on him (back: red)');
strike(foes[0], p, { red: true }); assert.equal(storm.wearer(Game).body, p, 'its wearer\'s landed red blow hands it back');
step(L.guard + 0.05);
foes[2].x = foes[1].x + 1.2; foes[2].z = foes[1].z; foes[2].y = foes[1].y;
const near0 = foes[2].hp, far = foes[0]; far.x = foes[1].x + 12; const far0 = far.hp, w0 = foes[1].hp;
strike(p, foes[1]);
const W = storm.wearer(Game); assert.equal(W.body, foes[1]);
const p0 = p.hp;
step(W.left + dt * 2);
assert.equal(heard.stormBolt.length, 1, 'the bolt falls when the mark runs out');
assert.equal(heard.stormBolt[0].body, foes[1], 'on whoever wears it');
assert.ok(w0 - foes[1].hp >= foes[1].def.hp * L.bolt.foe - 1 || !foes[1].alive(), `it takes ${L.bolt.foe} of its wearer's bar`);
assert.ok(foes[2].hp < near0 || !foes[2].alive(), 'and splashes the foe beside it');
assert.equal(far.hp, far0, 'not one far off');
assert.equal(p.hp, p0, 'nor the player, out of its splash');
assert.equal(storm.wearer(Game), null, 'the sky empty after the bolt');
step(L.again + 0.05);
assert.equal(storm.wearer(Game) && storm.wearer(Game).body, p, 'and then it marks the player again');
// Worn out on the player: it takes its share of his bar.
const before = p.hp; p.state = 'idle';
step(L.count + dt * 2);
assert.equal(heard.stormBolt.length, 2, 'it falls on him if he keeps it');
assert.ok(before - p.hp >= Math.round(p.maxHp * L.bolt.player) - 1, `it takes ${L.bolt.player} of his bar (${before - p.hp})`);
// Out of reach of any blow but a dodge's (a takedown's grace here), he holds the bolt until he is back.
step(L.again + 0.05);
assert.equal(storm.wearer(Game) && storm.wearer(Game).body, p, 'marked again');
p.execGrace = 100; p.hp = p.maxHp;
step(L.count + 0.5);
assert.equal(heard.stormBolt.length, 2, 'no bolt while he is in a takedown');
p.execGrace = 0; step(dt * 2);
assert.equal(heard.stormBolt.length, 3, 'it falls as soon as he is back');
// The fight over, it clears.
for (const e of foes) { e.hp = 0; e.setState(ES.DEAD); }
step(L.again + L.first + 0.5);
assert.equal(storm.wearer(Game), null, 'the fight over, no mark');
// A level loaded leaves no mark behind (Game.load resets it).
Game.stormState = { zone: zone, holder: p, left: 3, count: 7, guard: 0, wait: 0, marks: 0, bolts: 0 };
storm.reset(Game); assert.equal(storm.wearer(Game), null, 'a level loaded clears the mark');
console.log(`stormhold-storm: ${heard.stormMark.length} marks, ${heard.stormBolt.length} bolts (count ${L.count} s, pass ${L.pass} s, bolt ${JSON.stringify(L.bolt)}): ok`);
assert.match(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'js', 'game.js'), 'utf8'), /riot\.reset\(\);[^\n]*stormMark\.reset\(this\)/, 'and Game.load calls it beside the riot\'s');
