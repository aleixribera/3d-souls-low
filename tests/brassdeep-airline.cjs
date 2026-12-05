'use strict';
// The air line, Brassdeep's rule (pass 446; js/airline.js, docs/story/brassdeep-progress.md "The one big idea"): a wound on
// one of a line is loose until a partner is struck, and pumps back if none is; partners struck together seal each other;
// the last of a line suits up; Old Ironlung's crank pumps every loose wound on his line back at once. Held as relations to
// the level's own `airline`. Through the server's simulation, stepping the line as Game.update does.
// node tests/brassdeep-airline.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 7 }), g = name => sim.inspect().Game.update.constructor('return ' + name)();
sim.start('level', 'brassdeep');
const Game = sim.inspect().Game, air = g('airline'), events = g('events'), ES = g('ES');
const L = Game.level.airline, dt = 1 / 60;
assert.ok(air.on(Game), 'Brassdeep keeps its air lines');
const heard = { airSeal: 0, airPumping: 0, airSuit: 0, airPump: 0 };
for (const k of Object.keys(heard)) events.on(k, () => heard[k]++);
const step = secs => { for (let i = 0; i < Math.ceil(secs / dt); i++) air.update(Game, dt); };
const zoneFoes = id => Game.enemies.filter(e => e.zone === id);

// The landing: one pair on one line
const [A, B] = zoneFoes('bd-landing');
assert.ok(A && B && A.line && A.line === B.line, 'the landing\'s two mudlarks share a line');
step(dt);
const hit = (e, n) => e.loseHp(n);
// A struck alone: loose, then pumped back
hit(A, 30); step(dt * 2);
assert.ok(air.loose(A) >= 29 && !air.pumping(A), `a wound on one is loose (${air.loose(A)})`);
step(L.hold - 0.2);
assert.ok(air.loose(A) > 0 && !air.pumping(A), 'it waits for the partner\'s blow');
step(0.3 + 30 / (L.pump * A.def.hp) + 0.2);
assert.equal(A.hp, A.def.hp, 'unanswered, it pumps back whole');
assert.equal(air.loose(A), 0);
// A struck, then B: A's wound sealed; B's loose
hit(A, 30); step(dt * 2); hit(B, 20); step(dt * 2);
assert.equal(air.loose(A), 0, 'a blow on the partner seals the wound');
assert.equal(A.hp, A.def.hp - 30, 'and it stays');
assert.ok(air.loose(B) >= 19, 'the partner\'s own wound loose in turn');
step(L.hold + 20 / (L.pump * B.def.hp) + 0.5);
assert.equal(B.hp, B.def.hp, 'and pumps back if A is left alone');
assert.equal(A.hp, A.def.hp - 30, 'A\'s sealed wound never comes back');
// Both struck in one blow (a sweep across the pair): both sealed
hit(A, 10); hit(B, 10); step(dt * 2);
assert.ok(air.loose(A) === 0 && air.loose(B) === 0, 'partners struck together seal each other');
step(L.hold + 2);
assert.equal(B.hp, B.def.hp - 10, 'nothing pumps back');
// The last of the line suits up, once: sooner and heavier blows
const pace = B.pace, dmg = B.damageMul, poise = B.def.poise;
A.hp = 0; A.setState(ES.DEAD); step(dt * 2);
assert.ok(air.suited(B) && B.pace > pace && B.damageMul > dmg && B.def.poise > poise, `the last of a line suits up (pace ${pace} -> ${B.pace.toFixed(2)}, poise ${poise} -> ${B.def.poise})`);
assert.equal(heard.airSuit, 1); step(1); assert.equal(heard.airSuit, 1, 'once');
// and the last of a line's wounds stick: no partner left to strike
const hpB = B.hp; hit(B, 25); step(L.hold + 25 / (L.pump * B.def.hp) + 1);
assert.equal(B.hp, hpB - 25, 'the last of a line keeps its wounds');

// Old Ironlung's crank: every loose wound on his line back at once
const crew = zoneFoes('bd-cranes'), boss = crew.find(e => e.def.id === 'bdIronlung'), mates = crew.filter(e => e !== boss);
assert.ok(boss && mates.length >= 2 && crew.every(e => e.line === boss.line), 'every hose on the barge runs to Ironlung');
step(dt);
hit(mates[0], 25); step(dt * 2);
assert.ok(air.loose(mates[0]) > 0);
const crank = boss.def.attacks.find(a => a.hits.some(h => h.pump));
assert.ok(crank && crank.signal === 'blue', 'his crank a blue blow (a counter stops it)');
boss.attack = crank; boss.hitIndex = 0; boss.state = ES.ACTIVE; step(dt);
assert.ok(mates[0].hp < mates[0].def.hp && heard.airPump === 0, 'a crank that never lands (countered, dodged, missed) pumps nothing');
events.emit('strike', { strike: {}, attacker: boss, target: null, blocked: true }); step(dt);
assert.equal(mates[0].hp, mates[0].def.hp, 'his crank, landed or blocked, pumps the wound back at once');
assert.equal(heard.airPump, 1);
boss.state = ES.IDLE; step(dt); assert.equal(heard.airPump, 1, 'once a blow');

// The great bell: the sisters on one line
const sisters = zoneFoes('bd-greatbell');
assert.ok(sisters.length === 2 && sisters[0].line && sisters[0].line === sisters[1].line && sisters.every(e => e.isBoss()), 'Hale and Harrow share a line');
// a boss keeps its own phases as its suit
const H = sisters[0], hp0 = H.damageMul; sisters[1].hp = 0; sisters[1].setState(ES.DEAD); step(dt * 2);
assert.ok(air.suited(H) && H.damageMul === hp0, 'a boss alone keeps its own phase, nothing added');
const hH = H.hp; hit(H, 60); step(L.hold + 3); assert.equal(H.hp, hH - 60, 'and the sister left alone can be brought down: her wounds stick');
console.log(`brassdeep-airline: hold ${L.hold} s, pump ${L.pump} a s, suit ${JSON.stringify(L.suit)}; ${heard.airSeal} seals, ${heard.airPumping} pumped back: ok`);
