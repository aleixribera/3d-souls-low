'use strict';
// The arena kit (PLAN S3, js/arena-kit.js) in the lobby's simulation, the one Boss Rush online and alone runs:
// the greybox duel (js/levels/kit-shifts.js) shifts at its health marks, its floors burn a bot standing in them, its
// walls close in with every body inside, and the frame carries the kit's clock to the browsers.
// node tests/arena-kit.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const net = require('../src/game/net-protocol.js').ArenaNet;

const STEP = 1 / 60;
const sim = createSimulation({ seed: 7 });
sim.addBot();
sim.start('arena', 'kitShiftsCaptain'); sim.setPlayers([]);
const { Game, world, bots } = sim.inspect(), boss = Game.enemies[0], body = [...bots.values()][0].body;
const run = (seconds, each) => { for (let t = 0; t < seconds; t += STEP) { if (each) each(); sim.setPlayers([]); sim.tick(STEP); } };
const keepAlive = () => { body.maxHp = Math.max(body.maxHp, 1e6); body.hp = body.maxHp; };

assert.ok(world.kit, 'the greybox level opts into the kit');
assert.equal(world.kit.starts.length, 0);
assert.equal(world.hazards.length, 0, 'no floor burns before a shift');
assert.equal(world.maxX, 18); assert.equal(world.halfZ, 13);

// Above three quarters of his health: nothing changes, however long the fight.
run(2, keepAlive);
assert.equal(world.kit.starts.length, 0, 'no shift above its mark');

// Under three quarters of his health (one bar: his lit phase begins on it at half): the ends warn, then burn.
boss.hp = boss.def.hp * 0.7;
run(0.1, keepAlive);
assert.equal(world.kit.starts.length, 1, 'the first shift starts at its mark');
assert.equal(world.hazards.length, 0, 'it warns first');
let frame = sim.frame(false);
assert.deepEqual(frame.kit.starts.length, 1, 'the frame carries the kit');
const wire = new net.FrameEncoder().encode(frame, []), back = new net.FrameDecoder().decode(JSON.parse(JSON.stringify(wire)));
assert.equal(JSON.stringify(back.frame.kit), JSON.stringify(frame.kit), 'the kit survives the wire');
run(3.1, keepAlive);
assert.equal(world.hazards.length, 2, 'after its warning both ends burn');
assert.ok(world.hazards.every(h => h.kind === 'fire'));

// A bot held on the burning west end loses its health; the boss is kept away so only the floor hurts.
const pin = () => { body.x = body.px = -15; body.z = body.pz = 0; boss.x = 14; boss.z = 0; };
body.maxHp = 300; body.hp = 300;
run(1, pin);
const lost = 300 - body.hp;
assert.ok(lost > 10 && lost < 20, `the burning floor costs about 14 a second (lost ${lost.toFixed(1)})`);

// Under 0.45 of his health (lit by now): the walls close to 13 by 8 over 5 s.
boss.hp = boss.def.hp * 0.5;
run(0.5, keepAlive);
assert.equal(world.kit.starts.length, 1, 'not yet at half');
boss.hp = boss.def.hp * 0.4; boss.checkPhaseAt();
run(0.1, keepAlive);
assert.equal(boss.phase, 1, 'he is lit');
assert.equal(world.kit.starts.length, 2, 'the second shift starts');
run(1.5, keepAlive);
assert.ok(world.maxX > 17, 'the walls hold through the warning');
run(4.5, keepAlive);
assert.ok(world.maxX < 18 && world.maxX > 13, `the walls are sliding in (x ${world.maxX.toFixed(2)})`);
run(3, () => { keepAlive(); body.x = body.px = 16; body.z = body.pz = 12; });
assert.ok(Math.abs(world.maxX - 13) < 1e-9 && Math.abs(world.minX + 13) < 1e-9 && Math.abs(world.halfZ - 8) < 1e-9, 'the walls stop at 13 by 8');
run(0.2, keepAlive);
for (const b of [body, ...Game.enemies]) assert.ok(Math.abs(b.x) <= 13 + 1e-6 && Math.abs(b.z) <= 8 + 1e-6, `every body is pushed inside (${b.x.toFixed(2)}, ${b.z.toFixed(2)})`);
// Aleix, 2026-12-03 ("I like the idea but it is broken"): the walls closed onto the burning ends' edge, so the first
// shift vanished. Inside the closed walls, the ends still burn: a bot pressed against the east wall loses its health.
body.maxHp = 300; body.hp = 300;
run(1, () => { body.x = body.px = 30; body.z = body.pz = 0; boss.x = -8; boss.z = 0; });
assert.ok(body.x > 9 && 300 - body.hp > 10, `the east end still burns inside the closed walls (lost ${(300 - body.hp).toFixed(1)}, at x ${body.x.toFixed(2)})`);
frame = sim.frame(false);
assert.equal(frame.kit.starts.length, 2);

// A new fight starts the kit afresh; a fight in the plain arena carries no kit.
sim.start('arena', 'kitShiftsCaptain');
assert.equal(sim.inspect().world.kit.starts.length, 0); assert.equal(sim.inspect().world.maxX, 18);
sim.start('arena', 'pillagerCaptain');
assert.equal(sim.inspect().world.kit, null); assert.equal(sim.frame(false).kit, undefined);
console.log('arena kit: shifts in the shared simulation ok');
